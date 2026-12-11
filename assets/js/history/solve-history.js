import { AVERAGE_SIZES, getSolveValue, getTrimmedAverage } from '../solves/solve-statistics.js';
import { normalizeHistory } from '../solves/solve-records.js';

export const HISTORY_BATCH_SIZE = 50;
const RECENT_SOLVE_LIMIT = Math.max(...AVERAGE_SIZES);

export function createHistory({
  usesIndexedHistory, historyChannel, getStorage, loadStore, getCurrentEvent, getTimerPhase,
  eventStorageKey, writeStoredValue, normalizeScramble, console,
  isBrowsingHistory = () => false,
  historyMessage, renderStats, renderHistory, syncStatisticButtons, syncSolveActionAvailability, onSavingChanged,
}) {
  let historyStore = null;
  let historySnapshot = null;
  let historyLoading = usesIndexedHistory;
  let saving = false;
  let historyStatsPending = false;
  let historyInitialization = null;
  let historyFlushPromise = null;
  let historyNeedsRefresh = false;
  let historyRevision = 0;
  let oldestLoadedSequence = null;
  let loadedHistory = null;
  let fallbackHistoryLimit = HISTORY_BATCH_SIZE;
  let olderHistoryRequest = null;
  let olderHistoryFailed = false;
  let scrollReset = 0;
  let lastSolveRecord = null;
  const pendingHistoryOperations = [];
  const migratedHistoryEvents = new Set();
  let recentSolves = usesIndexedHistory ? [] : loadHistory(getCurrentEvent());
  let lastSolveId = null;


  function loadHistory(eventCode) {
    try {
      // The size guard for preferences must not truncate existing solve archives.
      const value = getStorage().getItem(eventStorageKey(eventCode));
      return normalizeHistory(value ? JSON.parse(value) : [], eventCode, normalizeScramble);
    } catch { return []; }
  }

  function syncHistorySaveState() {
    // Keep the advertised save state until the flush finishes its snapshot refresh.
    saving = historyLoading || pendingHistoryOperations.length > 0;
    onSavingChanged(saving);
  }

  function resetHistoryList() {
    oldestLoadedSequence = null;
    loadedHistory = null;
    fallbackHistoryLimit = HISTORY_BATCH_SIZE;
    olderHistoryRequest = null;
    olderHistoryFailed = false;
    scrollReset += 1;
  }

  function findSolve(id) {
    const matches = solve => String(solve?.id) === String(id);
    return recentSolves.find(matches) || loadedHistory?.find(matches) ||
      (matches(lastSolveRecord) ? lastSolveRecord : null) ||
      (matches(historySnapshot?.bestSingle) ? historySnapshot.bestSingle : null) ||
      historySnapshot?.bestAvg5?.solves.find(matches);
  }

  async function migrateHistoryEvent(eventCode) {
    if (migratedHistoryEvents.has(eventCode)) return;
    await historyStore.migrate(eventCode, loadHistory(eventCode));
    migratedHistoryEvents.add(eventCode);
  }

  async function refreshStoredHistory(eventCode = getCurrentEvent()) {
    const revision = historyRevision;
    const oldestSequence = oldestLoadedSequence;
    await migrateHistoryEvent(eventCode);
    const snapshot = await historyStore.snapshot(eventCode, oldestSequence);
    if (eventCode !== getCurrentEvent() || revision !== historyRevision || pendingHistoryOperations.length) return;
    historySnapshot = snapshot;
    recentSolves = snapshot.latest;
    loadedHistory = oldestSequence === null ? null : snapshot.page;
    historyStatsPending = false;
    renderStats();
    renderHistory();
    syncSolveActionAvailability();
  }

  async function initializeHistory() {
    if (historyInitialization) return historyInitialization;
    historyMessage();
    historyInitialization = (async () => {
      try {
        const { openHistoryStore } = await loadStore();
        historyStore = await openHistoryStore();
        await refreshStoredHistory();
        historyLoading = false;
        syncHistorySaveState();
        historyMessage();
        syncStatisticButtons();
        renderHistory();
        return true;
      } catch (error) {
        historyLoading = false;
        syncHistorySaveState();
        historyMessage('History storage is unavailable. New solves stay in this tab until Retry succeeds.', true);
        console.error('Unable to load solve history.', error);
        return false;
      }
    })();
    return historyInitialization;
  }

  async function persistHistoryOperation(operation) {
    const { eventCode } = operation;
    await migrateHistoryEvent(eventCode);
    if (operation.type === 'append') {
      await historyStore.append(eventCode, operation.entry);
    } else if (operation.type === 'change') {
      await historyStore.change(eventCode, operation.id, operation.action);
    } else if (operation.type === 'clear') {
      await historyStore.clear(eventCode);
      writeStoredValue(eventStorageKey(eventCode), '[]');
    }
  }

  function flushHistoryOperations() {
    if (historyFlushPromise) return historyFlushPromise;
    historyFlushPromise = (async () => {
      try {
        if (!historyStore && !(await initializeHistory())) return;
        do {
          while (pendingHistoryOperations.length) {
            const operation = pendingHistoryOperations[0];
            try {
              await persistHistoryOperation(operation);
            } catch (error) {
              // An explicit Clear supersedes unsaved changes for this event, even if
              // the in-flight write fails because storage is full.
              if (!pendingHistoryOperations.includes(operation)) continue;
              throw error;
            }
            const index = pendingHistoryOperations.indexOf(operation);
            if (index !== -1) pendingHistoryOperations.splice(index, 1);
            historyChannel?.postMessage({ eventCode: operation.eventCode });
          }
          historyNeedsRefresh = false;
          await refreshStoredHistory();
        } while (pendingHistoryOperations.length || historyNeedsRefresh);
        if (!olderHistoryFailed) historyMessage();
      } catch (error) {
        historyMessage('Could not save history. Keep this tab open and Retry after freeing browser storage.', true);
        console.error('Unable to save solve history.', error);
      } finally {
        historyFlushPromise = null;
        syncHistorySaveState();
      }
    })();
    return historyFlushPromise;
  }

  function saveHistory(operation) {
    if (!usesIndexedHistory) {
      try { getStorage().setItem(eventStorageKey(getCurrentEvent()), JSON.stringify(normalizeHistory(recentSolves, getCurrentEvent(), normalizeScramble))); }
      catch { historyMessage('Could not save history. Keep this tab open and free browser storage.', true); }
      return;
    }
    if (!operation) return;
    historyRevision += 1;
    if (operation.type === 'clear') {
      for (let index = pendingHistoryOperations.length - 1; index >= 0; index -= 1) {
        if (pendingHistoryOperations[index].eventCode === getCurrentEvent()) pendingHistoryOperations.splice(index, 1);
      }
    }
    pendingHistoryOperations.push({ ...operation, eventCode: getCurrentEvent(),
      ...(operation.entry ? { entry: { ...operation.entry } } : {}) });
    syncHistorySaveState();
    void flushHistoryOperations();
  }

  function appendToVisibleHistory(entry) {
    if (!isBrowsingHistory()) resetHistoryList();
    else if (loadedHistory) loadedHistory = [...loadedHistory, entry];
    else if (!usesIndexedHistory) fallbackHistoryLimit += 1;
    recentSolves.push(entry);
    if (usesIndexedHistory) recentSolves = recentSolves.slice(-RECENT_SOLVE_LIMIT);
    lastSolveId = entry.id;
    lastSolveRecord = entry;
    if (historySnapshot) {
      const value = getSolveValue(entry);
      historySnapshot.count += 1;
      if (value !== null) { historySnapshot.validCount += 1; historySnapshot.total += value; }
      if (value !== null && (!historySnapshot.bestSingle || value < getSolveValue(historySnapshot.bestSingle))) historySnapshot.bestSingle = entry;
      const latestAverage = getTrimmedAverage(recentSolves, 5);
      if (latestAverage.value !== null && !latestAverage.isDnf &&
          (!historySnapshot.bestAvg5 || latestAverage.value < historySnapshot.bestAvg5.value)) historySnapshot.bestAvg5 = latestAverage;
      historySnapshot.latest = recentSolves;
      for (const size of AVERAGE_SIZES) {
        historySnapshot['avg' + size] = size === 5 ? latestAverage : getTrimmedAverage(recentSolves, size);
      }
    }
    saveHistory({ type: 'append', entry });
  }

  async function loadOlderSolves() {
    const { visibleSolves, canLoadOlder } = getHistoryList();
    if (!canLoadOlder || !visibleSolves.length) return;
    if (!usesIndexedHistory) {
      fallbackHistoryLimit += HISTORY_BATCH_SIZE;
      renderHistory();
      return;
    }
    if (!historyStore) return;

    const eventCode = getCurrentEvent();
    const revision = historyRevision;
    const request = historyStore.readOlderSolves(eventCode, visibleSolves[0].sequence, HISTORY_BATCH_SIZE);
    olderHistoryRequest = request;
    try {
      const older = await request;
      if (revision !== historyRevision || eventCode !== getCurrentEvent()) return;
      if (older.length) {
        oldestLoadedSequence = older[0].sequence;
        loadedHistory = [...older, ...visibleSolves];
      } else {
        await refreshStoredHistory(eventCode);
      }
    } catch (error) {
      if (revision !== historyRevision || eventCode !== getCurrentEvent()) return;
      olderHistoryFailed = true;
      historyMessage('Could not load older solves. Select Retry to try again.', true);
      console.error('Unable to load older solves.', error);
    } finally {
      if (olderHistoryRequest === request) {
        olderHistoryRequest = null;
        renderHistory();
      }
    }
  }


  function changeSolve(solveId, action) {
    const entry = findSolve(solveId);
    if (!entry) return;

    if (action === 'delete') {
      recentSolves = recentSolves.filter(solve => String(solve.id) !== solveId);
      if (loadedHistory) loadedHistory = loadedHistory.filter(solve => String(solve.id) !== solveId);
    } else if (action === 'dnf') {
      entry.result = 'dnf';
      entry.timeMs = null;
    } else if (action === 'plus2') {
      entry.result = '+2';
      entry.timeMs = entry.baseTimeMs + 2000;
    } else if (action === 'reset') {
      entry.result = 'ok';
      entry.timeMs = entry.baseTimeMs;
    } else {
      return;
    }

    if (action !== 'delete' && loadedHistory) {
      const loadedEntry = loadedHistory.find(solve => String(solve.id) === solveId);
      if (loadedEntry && loadedEntry !== entry) {
        loadedEntry.result = entry.result;
        loadedEntry.timeMs = entry.timeMs;
      }
    }
    if (action === 'delete' && String(lastSolveId) === solveId) {
      lastSolveId = null;
      syncSolveActionAvailability();
    }

    if (usesIndexedHistory) historyStatsPending = true;
    saveHistory({ type: 'change', id: solveId, action });
    renderStats();
    renderHistory();

    return entry;
  }


  function getHistoryList() {
    const total = historySnapshot ? historySnapshot.count : recentSolves.length;
    const visibleSolves = loadedHistory || recentSolves.slice(-(usesIndexedHistory ? HISTORY_BATCH_SIZE : fallbackHistoryLimit));
    const canLoadOlder = visibleSolves.length < total && !historyLoading && !olderHistoryRequest &&
      !olderHistoryFailed && !historyFlushPromise && !pendingHistoryOperations.length && getTimerPhase() === 'ready';
    return { total, visibleSolves, historyLoading, canLoadOlder, scrollReset };
  }


  function switchEvent() {
    historyRevision += 1;
    resetHistoryList();
    historySnapshot = null;
    historyStatsPending = false;
    historyLoading = usesIndexedHistory;
    syncHistorySaveState();
    recentSolves = usesIndexedHistory ? [] : loadHistory(getCurrentEvent());
    lastSolveRecord = null;
    lastSolveId = null;
    if (usesIndexedHistory) {
      const eventCode = getCurrentEvent();
      void initializeHistory().then(async ready => {
        if (!ready) return;
        try { await flushHistoryOperations(); }
        finally {
          if (eventCode === getCurrentEvent()) { historyLoading = false; syncHistorySaveState(); syncStatisticButtons(); renderHistory(); }
        }
      });
    }
  }


  function clearHistory(resetTimer) {
    recentSolves = [];
    lastSolveId = null;
    lastSolveRecord = null;
    resetHistoryList();
    if (historySnapshot) historySnapshot = { count: 0, validCount: 0, total: 0, latest: [],
      bestSingle: null, bestAvg5: null,
      ...Object.fromEntries(AVERAGE_SIZES.map(size => ['avg' + size, getTrimmedAverage([], size)])) };
    resetTimer();
    saveHistory({ type: 'clear' });
    renderStats();
    renderHistory();
  }


  function retry() {
    if (!usesIndexedHistory) { saveHistory(); return; }
    if (historyFlushPromise) return;
    const retryOlderSolves = olderHistoryFailed;
    const previousScrollReset = scrollReset;
    olderHistoryFailed = false;
    historyStore?.close();
    historyStore = null;
    historyInitialization = null;
    migratedHistoryEvents.clear();
    void flushHistoryOperations().then(() => {
      if (retryOlderSolves && scrollReset === previousScrollReset) void loadOlderSolves();
    });
  }


  function start() {
    syncHistorySaveState();
    if (usesIndexedHistory) {
      void initializeHistory().then(ready => { if (ready) void flushHistoryOperations(); });
    }
  }

  function bindRefreshEvents(onVisible) {
    historyChannel?.addEventListener('message', event => {
      if (event.data?.eventCode === getCurrentEvent() && !historyLoading && getTimerPhase() === 'ready') {
        historyRevision += 1;
        historyNeedsRefresh = true;
        void flushHistoryOperations();
      }
    });
    onVisible(() => {
      if (historyStore && !historyLoading && getTimerPhase() === 'ready') {
        historyRevision += 1;
        historyNeedsRefresh = true;
        void flushHistoryOperations();
      }
    });
  }

  return {
    start, switchEvent, clearHistory, retry, bindRefreshEvents, loadOlderSolves,
    getHistoryList, findSolve, changeSolve, appendToVisibleHistory,
    isSaving: () => saving,
    isLoading: () => historyLoading,
    areStatsPending: () => historyStatsPending,
    getSnapshot: () => historySnapshot,
    getRecentSolves: () => recentSolves,
    getLastSolveId: () => lastSolveId,
    clearLastSolve() { lastSolveId = null; },
  };
}
