import { formatHistoryValue } from '../solves/solve-format.js';
import { HISTORY_BATCH_SIZE } from './solve-history.js';

export function createHistoryView({ document, window, getHistoryList, getTimerPhase }) {
  const solveList = document.getElementById('solveList');
  const clearHistoryButton = document.getElementById('clearHistory');
  const historyRange = document.getElementById('historyRange');
  const historyStorageStatus = document.getElementById('historyStorageStatus');
  const retryHistoryButton = document.getElementById('retryHistory');

  const topSpacer = createSpacer();
  const bottomSpacer = createSpacer();
  let renderedRows = new Map();
  let renderedHistory = [];
  let rowHeight = 0;
  let lastScrollReset = null;
  let emptyMessage = null;
  let scrollScheduled = false;
  let loadOlderSolves;

  function createSpacer() {
    const spacer = document.createElement('li');
    spacer.className = 'solve-list-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    return spacer;
  }

  function syncHistorySummary(total, loadedCount, historyLoading) {
    if (clearHistoryButton) clearHistoryButton.disabled = historyLoading || getTimerPhase() === 'solving';
    if (historyRange) {
      const text = loadedCount ? `${total - loadedCount + 1}–${total} of ${total}` : '';
      if (historyRange.textContent !== text) historyRange.textContent = text;
      historyRange.hidden = total <= HISTORY_BATCH_SIZE || !loadedCount;
    }
  }

  function createHistoryRow(id) {
    const item = document.createElement('li');
    item.className = 'solve-item';

    const button = document.createElement('button');
    button.className = 'solve-record-button';
    button.type = 'button';
    button.dataset.solveId = id;

    const index = document.createElement('span');
    index.className = 'index';
    const time = document.createElement('span');
    time.className = 'time';
    const tag = document.createElement('span');
    tag.className = 'tag';

    button.append(index, time, tag);
    item.appendChild(button);
    return { item, index, time, tag };
  }

  // History arrays are chronological, while the list reads newest first.
  function solveAt(history, index) {
    return history[history.length - 1 - index];
  }

  function anchoredScrollTop(history, previousRowHeight, resetScroll) {
    const scrollTop = solveList.scrollTop || 0;
    if (resetScroll || !scrollTop) return 0;
    if (!previousRowHeight || !rowHeight) return scrollTop;
    const previousIndex = Math.floor(scrollTop / previousRowHeight);
    const offsetInRow = scrollTop % previousRowHeight;

    // If the anchor was deleted, keep its next surviving neighbor in view.
    const anchorId = solveAt(renderedHistory, previousIndex)?.id;
    if (anchorId === undefined) return scrollTop;
    if (solveAt(history, previousIndex)?.id === anchorId) return previousIndex * rowHeight + offsetInRow;
    const positions = new Map(history.map((solve, index) => [solve.id, history.length - 1 - index]));
    for (let index = previousIndex; index < renderedHistory.length; index += 1) {
      const match = positions.get(solveAt(renderedHistory, index).id);
      if (match !== undefined) return match * rowHeight + offsetInRow;
    }
    return scrollTop;
  }

  function syncChildren(children) {
    let next = solveList.firstElementChild;
    for (const child of children) {
      if (next === child) next = child.nextElementSibling;
      else solveList.insertBefore(child, next);
    }
    while (next) {
      const sibling = next.nextElementSibling;
      solveList.removeChild(next);
      next = sibling;
    }
  }

  function renderWindow(history, total, requestedScrollTop) {
    const viewportHeight = solveList.clientHeight;
    const useWindow = rowHeight > 0 && viewportHeight > 0;
    // One viewport of overscan on each side gives scroll events time to catch up.
    const maxScrollTop = useWindow ? Math.max(0, history.length * rowHeight + 4 - viewportHeight) : 0;
    const scrollTop = useWindow ? Math.min(requestedScrollTop, maxScrollTop) : requestedScrollTop;
    const first = useWindow ? Math.max(0, Math.floor((scrollTop - viewportHeight) / rowHeight)) : 0;
    const end = useWindow ? Math.min(history.length, Math.ceil((scrollTop + 2 * viewportHeight) / rowHeight)) : history.length;
    const rows = new Map();
    const children = [];

    if (useWindow) {
      topSpacer.style.height = `${first * rowHeight}px`;
      children.push(topSpacer);
    }
    for (let index = first; index < end; index += 1) {
      const solve = solveAt(history, index);
      const id = String(solve.id);
      const row = renderedRows.get(id) ?? createHistoryRow(id);
      const number = String(total - index);
      const time = formatHistoryValue(solve);
      const tag = solve.result === 'dnf' ? 'DNF' : solve.tag || '';
      if (row.index.textContent !== number) row.index.textContent = number;
      if (row.time.textContent !== time) row.time.textContent = time;
      if (row.tag.textContent !== tag) row.tag.textContent = tag;
      row.item.setAttribute('aria-posinset', index + 1);
      row.item.setAttribute('aria-setsize', total);
      rows.set(id, row);
      children.push(row.item);
    }
    if (useWindow) {
      bottomSpacer.style.height = `${(history.length - end) * rowHeight}px`;
      children.push(bottomSpacer);
    }
    const activeSolve = document.activeElement?.dataset?.solveId;
    if (renderedRows.has(activeSolve) && !rows.has(activeSolve)) solveList.focus({ preventScroll: true });
    syncChildren(children);
    renderedRows = rows;
    if (Math.abs((solveList.scrollTop || 0) - scrollTop) > 0.5) solveList.scrollTop = scrollTop;
  }

  function prefetchIfNearEnd() {
    const remaining = solveList.scrollHeight - solveList.clientHeight - solveList.scrollTop;
    if (solveList.clientHeight && remaining <= solveList.clientHeight) void loadOlderSolves?.();
  }

  function renderHistory() {
    if (!solveList) return;

    const { total, visibleSolves, historyLoading, scrollReset } = getHistoryList();
    syncHistorySummary(total, visibleSolves.length, historyLoading);
    const resetScroll = scrollReset !== lastScrollReset;
    lastScrollReset = scrollReset;
    const previousRowHeight = rowHeight;
    rowHeight = Number.parseFloat(window.getComputedStyle?.(solveList).getPropertyValue('--solve-row-height')) || 0;

    if (!visibleSolves.length) {
      const message = historyLoading ? 'Loading saved solves...' : 'No solves yet in this session.';
      if (emptyMessage !== message || resetScroll) {
        const emptyItem = document.createElement('li');
        emptyItem.className = 'solve-empty';
        emptyItem.textContent = message;
        solveList.replaceChildren(emptyItem);
      }
      emptyMessage = message;
      renderedRows.clear();
    } else {
      renderWindow(visibleSolves, total, anchoredScrollTop(visibleSolves, previousRowHeight, resetScroll));
      emptyMessage = null;
    }
    renderedHistory = visibleSolves;
    prefetchIfNearEnd();
  }

  function historyMessage(message = '', retry = false) {
    if (historyStorageStatus) {
      historyStorageStatus.textContent = message;
      historyStorageStatus.hidden = !message;
    }
    if (retryHistoryButton) retryHistoryButton.hidden = !retry;
  }

  function bindHistoryActions(history) {
    loadOlderSolves = history.loadOlderSolves;
    solveList?.addEventListener('scroll', () => {
      if (scrollScheduled) return;
      if (!window.requestAnimationFrame) {
        prefetchIfNearEnd();
        return;
      }
      scrollScheduled = true;
      window.requestAnimationFrame(() => {
        scrollScheduled = false;
        const { total, visibleSolves } = getHistoryList();
        if (visibleSolves.length) renderWindow(visibleSolves, total, solveList.scrollTop);
        prefetchIfNearEnd();
      });
    }, { passive: true });
    if (solveList && window.ResizeObserver) new window.ResizeObserver(renderHistory).observe(solveList);
    retryHistoryButton?.addEventListener('click', history.retry);
  }

  return {
    renderHistory, historyMessage, bindHistoryActions,
    isBrowsing: () => (solveList?.scrollTop || 0) > 0,
  };
}
