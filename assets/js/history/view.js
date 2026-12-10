import { HISTORY_PAGE_SIZE } from './controller.js';
import { formatHistoryValue } from '../domain/solve-format.js';

export function createHistoryView({ document, getPage, getTimerPhase }) {
  const solveList = document.getElementById('solveList');
  const clearHistoryButton = document.getElementById('clearHistory');
  const historyPagination = document.getElementById('historyPagination');
  const historyRange = document.getElementById('historyRange');
  const olderHistoryButton = document.getElementById('olderHistory');
  const newerHistoryButton = document.getElementById('newerHistory');
  const historyStorageStatus = document.getElementById('historyStorageStatus');
  const retryHistoryButton = document.getElementById('retryHistory');
  let historyRenderedSignature = null;

  function syncHistoryPagination({ total, offset, visibleCount, historyLoading, busy, hasOlder, hasNewer }) {
    if (clearHistoryButton) clearHistoryButton.disabled = historyLoading || getTimerPhase() === 'solving';
    if (historyPagination) historyPagination.hidden = total <= HISTORY_PAGE_SIZE;
    if (historyRange) {
      const firstSolveNumber = total - offset - visibleCount + 1;
      const lastSolveNumber = total - offset;
      historyRange.textContent = total ? firstSolveNumber + '–' + lastSolveNumber + ' of ' + total : '';
    }

    if (olderHistoryButton) olderHistoryButton.disabled = busy || !hasOlder;
    if (newerHistoryButton) newerHistoryButton.disabled = busy || !hasNewer;
  }

  function createHistoryItem(entry, solveNumber) {
    const item = document.createElement('li');
    item.className = 'solve-item';

    const recordButton = document.createElement('button');
    recordButton.className = 'solve-record-button';
    recordButton.type = 'button';
    recordButton.dataset.solveId = String(entry.id);

    const indexLabel = document.createElement('span');
    indexLabel.className = 'index';
    indexLabel.textContent = String(solveNumber);

    const timeLabel = document.createElement('span');
    timeLabel.className = 'time';
    timeLabel.textContent = formatHistoryValue(entry);

    const tagLabel = document.createElement('span');
    tagLabel.className = 'tag';
    tagLabel.textContent = entry.result === 'dnf' ? 'DNF' : entry.tag;

    recordButton.append(indexLabel, timeLabel, tagLabel);
    item.appendChild(recordButton);
    return item;
  }

  function renderHistory() {
    if (!solveList) return;

    const { total, offset, visibleSolves, historyLoading, busy, hasOlder, hasNewer } = getPage();
    syncHistoryPagination({ total, offset, visibleCount: visibleSolves.length, historyLoading, busy, hasOlder, hasNewer });

    // Preserve matching rows so an asynchronous save cannot detach a tapped button.
    const signature = JSON.stringify([total, offset, historyLoading,
      visibleSolves.map(solve => [solve.id, solve.baseTimeMs, solve.result, solve.tag])]);
    if (signature === historyRenderedSignature) return;
    historyRenderedSignature = signature;
    solveList.replaceChildren();

    if (!visibleSolves.length) {
      const emptyItem = document.createElement('li');
      emptyItem.className = 'solve-empty';
      emptyItem.textContent = historyLoading ? 'Loading saved solves...' : 'No solves yet in this session.';
      solveList.appendChild(emptyItem);
      return;
    }

    [...visibleSolves].reverse().forEach((entry, index) => {
      solveList.appendChild(createHistoryItem(entry, total - offset - index));
    });
  }

  function historyMessage(message = '', retry = false) {
    if (historyStorageStatus) {
      historyStorageStatus.textContent = message;
      historyStorageStatus.hidden = !message;
    }
    if (retryHistoryButton) retryHistoryButton.hidden = !retry;
  }

  function bindHistoryActions({ browseHistory, retry }) {
    olderHistoryButton?.addEventListener('click', () => void browseHistory(true));
    newerHistoryButton?.addEventListener('click', () => void browseHistory(false));
    retryHistoryButton?.addEventListener('click', retry);
  }

  return { renderHistory, historyMessage, bindHistoryActions };
}
