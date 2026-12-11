import { AVERAGE_SIZES, getBestAverage, getSolveValue, getTrimmedAverage } from '../solves/solve-statistics.js';
import { formatMetric } from '../solves/solve-time.js';
import { formatHistoryValue } from '../solves/solve-format.js';
import { getEventLabel } from '../puzzles/puzzle-events.js';

function showMetric(element, value) {
  if (!element) return;
  element.textContent = value;
  element.style.setProperty('--metric-length', value.length);
}

export function createStatisticsView({ document, history, getCurrentEvent, getTimerPhase, showSolveDetails, isSolveDetailsOpen }) {
  // Statistics Elements
  const bestTimeEl = document.getElementById('bestTime');
  const bestAvg5El = document.getElementById('bestAvg5');
  const averageTimeElements = Object.fromEntries(AVERAGE_SIZES.map(size => [size, document.getElementById('avg' + size)]));
  const meanTimeEl = document.getElementById('meanTime');
  const statisticButtons = Object.fromEntries(['bestSingle', 'bestAvg5', ...AVERAGE_SIZES.map(size => 'avg' + size)]
    .map(kind => [kind, document.getElementById('stat-' + kind)]));
  let statisticTargets = {};
  const averageDetails = document.getElementById('averageDetails');
  const averageDetailsTitle = document.getElementById('averageDetailsTitle');
  const averageDetailsText = document.getElementById('averageDetailsText');
  const closeAverageDetailsButton = document.getElementById('closeAverageDetails');
  const copyAverageDetailsButton = document.getElementById('copyAverageDetails');
  const copyAverageStatus = document.getElementById('copyAverageStatus');
  let averageDetailsTrigger = null;

  function syncStatisticButtons() {
    for (const [kind, button] of Object.entries(statisticButtons)) {
      if (button) button.disabled = getTimerPhase() !== 'ready' || history.isLoading() || history.areStatsPending() || !statisticTargets[kind];
    }
  }

  function getSessionStatistics() {
    if (history.getSnapshot()) {
      const { bestSingle, bestAvg5, total, validCount } = history.getSnapshot();
      return { bestSingle, bestAvg5, meanTime: validCount ? total / validCount : null };
    }

    const validSolves = history.getRecentSolves().filter(solve => Number.isFinite(getSolveValue(solve)));
    const bestSingle = validSolves.reduce((best, solve) =>
      !best || getSolveValue(solve) < getSolveValue(best) ? solve : best, null);
    const totalTime = validSolves.reduce((sum, solve) => sum + getSolveValue(solve), 0);
    return {
      bestSingle,
      bestAvg5: getBestAverage(history.getRecentSolves(), 5),
      meanTime: validSolves.length ? totalTime / validSolves.length : null,
    };
  }

  function renderStats() {
    if (!bestTimeEl || !bestAvg5El) return;
    const { bestSingle, bestAvg5, meanTime } = getSessionStatistics();
    statisticTargets = { bestSingle, bestAvg5 };
    for (const size of AVERAGE_SIZES) {
      const kind = 'avg' + size;
      const average = history.getSnapshot()?.[kind] || getTrimmedAverage(history.getRecentSolves(), size);
      statisticTargets[kind] = average.solves.length ? average : null;
      showMetric(averageTimeElements[size], average.isDnf ? 'DNF' : formatMetric(average.value));
    }
    showMetric(bestTimeEl, formatMetric(bestSingle ? getSolveValue(bestSingle) : null));
    showMetric(bestAvg5El, formatMetric(bestAvg5?.value));
    showMetric(meanTimeEl, formatMetric(meanTime));
    syncStatisticButtons();
  }

  function formatAverageBreakdown(kind, average) {
    const label = 'Average of ' + (kind === 'bestAvg5' ? 5 : kind.slice(3));
    const result = average.isDnf ? 'DNF' : formatMetric(average.value);
    const lines = average.solves.map((solve, index) => {
      const time = formatHistoryValue(solve);
      const markedTime = average.excludedIndices.includes(index) ? '(' + time + ')' : time;
      return markedTime + ' - ' + (solve.scramble || 'Scramble was not saved for this solve.');
    });
    return [label + ': ' + result, 'BTime — Scrambles Powered by TNoodle', ...lines].join('\n');
  }

  function showStatisticDetails(kind) {
    if (getTimerPhase() !== 'ready' || history.isLoading() || history.areStatsPending() || averageDetails?.open || isSolveDetailsOpen()) return;
    const target = statisticTargets[kind];
    if (!target) return;
    if (kind === 'bestSingle') {
      showSolveDetails(String(target.id));
      return;
    }
    if (!averageDetails || !averageDetailsText) return;
    const label = kind === 'bestAvg5' ? 'Best Ao5' : 'Ao' + kind.slice(3);
    averageDetailsTitle.textContent = label + ' · ' + getEventLabel(getCurrentEvent());
    averageDetailsText.textContent = formatAverageBreakdown(kind, target);
    if (copyAverageStatus) copyAverageStatus.textContent = '';
    averageDetailsTrigger = statisticButtons[kind];
    averageDetails.showModal();
  }

  function bindDetails() {
    // Native buttons support both touch and keyboard activation.
    for (const [kind, button] of Object.entries(statisticButtons)) {
      button?.addEventListener('click', () => showStatisticDetails(kind));
    }
    closeAverageDetailsButton?.addEventListener('click', () => averageDetails?.close());
    averageDetails?.addEventListener('close', () => {
      if (averageDetails.open) return;
      if (averageDetailsTrigger && !averageDetailsTrigger.disabled) averageDetailsTrigger.focus({ preventScroll: true });
      averageDetailsTrigger = null;
    });
    averageDetails?.addEventListener('click', event => {
      if (event.target === averageDetails) averageDetails.close();
    });
  }

  function bindCopy(copyText) {
    copyAverageDetailsButton?.addEventListener('click', async () => {
      if (!averageDetails?.open) return;
      const text = averageDetailsText.textContent;
      try {
        await copyText(text, averageDetails, copyAverageDetailsButton);
        if (averageDetails.open && averageDetailsText.textContent === text) copyAverageStatus.textContent = 'Average copied.';
      } catch {
        if (averageDetails.open && averageDetailsText.textContent === text) copyAverageStatus.textContent = 'Unable to copy. Please try again.';
      }
    });
  }

  return { renderStats, syncStatisticButtons, bindDetails, bindCopy, isDetailsOpen: () => Boolean(averageDetails?.open) };
}
