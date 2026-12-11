import { createSettingsView } from './settings/settings-menu.js';
import { createSolveDialogs } from './ui/solve-dialogs.js';
import { createStatisticsView } from './statistics/session-statistics.js';
import { startPwa } from './offline/install-and-updates.js';
import { bindClipboard } from './ui/clipboard.js';
import { formatHistoryValue } from './solves/solve-format.js';
import { generateSolveId } from './solves/solve-records.js';
import { createHistoryView } from './history/solve-list.js';
import { createHistory } from './history/solve-history.js';
import { createTimer } from './timer/solve-timer.js';
import { createScrambles } from './scrambles/scramble-queue.js';
import { fitScrambleNotation } from './scrambles/fit-scramble-notation.js';
import { bindScrambleDrawing } from './scrambles/scramble-drawing.js';
import { createPreferences } from './settings/preferences.js';
import { formatTime } from './solves/solve-time.js';
import { EVENTS, getEventLabel } from './puzzles/puzzle-events.js';
/**
 * @file BTime - Rubik's Cube Speedcubing Timer Application
 * @description Provides offline TNoodle scramble generation, 15s inspection,
 * spacebar/touch timing, manual time entry, Ao5 through Ao100 session statistics,
 * solve penalty management (DNF/+2), and multi-event support.
 */
// Scramble & Visualizer Elements
const scrambleText = document.getElementById('scrambleText');
fitScrambleNotation(scrambleText, window);
const newScrambleButton = document.getElementById('newScramble');

// Timer Elements
const timerPanel = document.getElementById('timerPanel');
const timerDisplay = document.getElementById('timerDisplay');
const timerState = document.getElementById('timerState');

// Solve Actions & History Elements
const solveActions = document.getElementById('solveActions');
const eventSelect = document.getElementById('eventSelect');

const preferences = createPreferences(() => localStorage);
const {
  eventStorageKey,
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
} = preferences;

// User Preferences
let currentEvent = loadEventPreference();
let inspectionEnabled = loadInspectionPreference();
const initialPalette = loadThemePreference();
let holdToStartEnabled = loadHoldToStartPreference();
let manualTimeEntryEnabled = loadManualTimeEntryPreference();
let hideTimeWhileSolving = loadHideTimePreference();

const drawing = bindScrambleDrawing({
  document, performance, console,
  loadDrawing: () => import('/assets/vendor/2a3049222214d6d1997b.mjs'),
  getCurrentEvent: () => currentEvent,
  getScrambleText: () => scrambles.getCurrentText(),
  isScrambleReady: () => scrambles.isReady(),
});
const { updateScrambleVisualization } = drawing;
const scrambles = createScrambles({
  getCurrentEvent: () => currentEvent,
  canWarmUp: () => !document.hidden && timer.getPhase() === 'ready',
  loadClient: () => import('./scrambles/tnoodle-client.mjs'),
  loadSavedScramble, saveScramble, scrambleText, updateScrambleVisualization,
  scheduleTimeout: (callback, delay) => window.setTimeout(callback, delay),
  performance, console,
});

/**
 * Modifies or deletes an existing solve entry (DNF, +2 penalty, revert, delete).
 * @param {string} solveId
 * @param {'dnf' | 'plus2' | 'reset' | 'delete'} action
 */
function applySolveAction(solveId, action) {
  const entry = history.changeSolve(solveId, action);
  if (!entry) return;

  dialogs.updateSelectedSolve(solveId, entry, action);

  // Update timer display if reverting the last completed solve
  if (String(history.getLastSolveId()) === solveId && action === 'reset') {
    updateDisplay(formatTime(entry.baseTimeMs));
  }
}

function syncSolveActionAvailability() {
  if (!solveActions) {
    return;
  }

  const hasDraft = hasManualTimeDraft();
  const phase = timer.getPhase();
  solveActions.querySelectorAll('.result-action').forEach((button) => {
    if (phase === 'solving') {
      button.disabled = true;
      return;
    }
    if (button.dataset.action === 'dnf') {
      button.disabled = phase !== 'ready';
      return;
    }
    if (manualTimeEntryEnabled) {
      button.disabled = phase !== 'ready' || !hasDraft;
      return;
    }

    button.disabled = !history.getLastSolveId();
  });
}

function recordSolve(finalTime, result = 'ok') {
  const scrambleUsed = scrambles.getCurrentText();
  const solveEntry = {
    id: generateSolveId(),
    baseTimeMs: finalTime,
    timeMs: result === 'dnf' ? null : result === '+2' ? finalTime + 2000 : finalTime,
    result,
    tag: getEventLabel(currentEvent),
    scramble: scrambleUsed,
  };

  history.appendToVisibleHistory(solveEntry);
  renderStats();
  renderHistory();
  scrambles.generate();
}

const settings = createSettingsView({ document, timerPanel, timerDisplay });
const { closeSettingsMenu } = settings;

let pwa;

function updatePwaAvailability() {
  pwa?.refreshUpdateAvailability();
}

const usesIndexedHistory = typeof indexedDB !== 'undefined';
const historyChannel = usesIndexedHistory && typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('btime-history') : null;
const historyView = createHistoryView({ document, window, getHistoryList: () => history.getHistoryList(), getTimerPhase: () => timer.getPhase() });
const { renderHistory, historyMessage } = historyView;
const history = createHistory({
  usesIndexedHistory, historyChannel, getStorage: () => localStorage,
  loadStore: () => import('./history/solve-history-store.js'),
  getCurrentEvent: () => currentEvent, getTimerPhase: () => timer.getPhase(),
  eventStorageKey, writeStoredValue, normalizeScramble, console,
  isBrowsingHistory: historyView.isBrowsing,
  historyMessage, renderStats: () => renderStats(), renderHistory,
  syncStatisticButtons: () => syncStatisticButtons(), syncSolveActionAvailability,
  onSavingChanged: saving => {
    document.body.dataset.historySaving = String(saving);
    updatePwaAvailability();
  },
});
const { findSolve } = history;
const dialogs = createSolveDialogs({
  document, customElements, performance, setTimeout, timerPanel,
  getCurrentEvent: () => currentEvent, getTimerPhase: () => timer.getPhase(),
  isHistoryLoading: history.isLoading, findSolve,
  clearHistory: () => history.clearHistory(resetSession), applySolveAction,
  hasDrawingFailed: drawing.hasFailed,
});
const { showSolveDetails, requestDeleteSolve, clearAllSolves, focusTimerAfterAction } = dialogs;

const statistics = createStatisticsView({
  document, history, getCurrentEvent: () => currentEvent, getTimerPhase: () => timer.getPhase(),
  showSolveDetails, isSolveDetailsOpen: dialogs.isSolveDetailsOpen,
});
const { renderStats, syncStatisticButtons } = statistics;

const timer = createTimer({
  document, window, navigator, performance, setTimeout, clearTimeout,
  requestAnimationFrame, cancelAnimationFrame, timerPanel, timerDisplay, timerState,
  isHistoryLoading: () => history.isLoading(),
  isInspectionEnabled: () => inspectionEnabled,
  isManualEntryEnabled: () => manualTimeEntryEnabled,
  isHoldDelayEnabled: () => holdToStartEnabled,
  isTimeHidden: () => hideTimeWhileSolving,
  recordSolve, getLastSolve: () => findSolve(history.getLastSolveId()),
  clearLastSolve: () => history.clearLastSolve(),
  closeSettingsMenu, syncStatisticButtons, syncSolveActionAvailability,
  onPhaseChanged: updatePwaAvailability,
});
const { recordInspectionDnf, resetSession,
  hasManualTimeDraft, syncManualTimeEntry, updateDisplay, recordManualTime, clearManualTimeDraft } = timer;

function handleShortcut(event, isSpace) {
  // Let the modal own Enter, Space and Escape while confirmation is open.
  if (dialogs.isDeleteConfirmationOpen() || statistics.isDetailsOpen()) return true;

  const penaltyActions = { '1': 'reset', '2': 'plus2', '3': 'dnf' };
  const deleteShortcut = event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey &&
    (event.code === 'KeyZ' || event.key?.toLowerCase() === 'z');
  const shortcutAction = deleteShortcut ? 'delete'
    : event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey
      ? penaltyActions[event.key] : null;
  if (shortcutAction) {
    // Leave typing and unrelated dialogs alone.
    if (
      timer.getPhase() !== 'ready' ||
      dialogs.isClearConfirmationOpen() ||
      event.target?.closest?.('input:not([readonly]), textarea, [contenteditable="true"]')
    ) {
      return true;
    }

    event.preventDefault();
    if (event.repeat) return true;

    const solveId = dialogs.isSolveDetailsOpen() ? dialogs.getSelectedSolveId() : history.getLastSolveId();
    const entry = findSolve(solveId);
    if (entry && (shortcutAction !== 'reset' || entry.result === '+2' || entry.result === 'dnf')) {
      if (shortcutAction === 'delete') {
        requestDeleteSolve(entry);
      } else {
        applySolveAction(String(entry.id), shortcutAction);
        focusTimerAfterAction();
      }
    }
    return true;
  }

  if (!isSpace) {
    if (event.key === 'Escape' && settings.isMenuOpen()) {
      closeSettingsMenu(true);
      return true;
    }
    
    // Alt+D: Clear all solves for current event
    if (event.altKey && (event.key === 'd' || event.key === 'D')) {
      event.preventDefault();
      clearAllSolves();
      return true;
    }
    
    return true;
  }

  return false;
}

timer.bindKeyboardAndStopControls(handleShortcut);

// Scramble Refresh Button
if (newScrambleButton) {
  newScrambleButton.addEventListener('click', (event) => {
    event.stopPropagation();
    newScrambleButton.blur();
    scrambles.generate();
  });
}

// Event Selector Dropdown
function syncEventSelectorWidth() {
  if (!eventSelect) return;
  const label = getEventLabel(currentEvent);
  const context = document.createElement('canvas').getContext?.('2d');
  if (context) context.font = '600 16px Inter, sans-serif';
  const textWidth = context ? context.measureText(label).width : label.length * 9;
  eventSelect.style.setProperty('--event-select-width', `${Math.max(64, Math.ceil(textWidth + 38))}px`);
}

if (eventSelect) {
  eventSelect.value = currentEvent;
  syncEventSelectorWidth();
  eventSelect.addEventListener('change', () => {
    const selectedEvent = EVENTS.find((event) => event.code === eventSelect.value);
    if (!selectedEvent || timer.getPhase() === 'solving') {
      eventSelect.value = currentEvent;
      return;
    }

    currentEvent = selectedEvent.code;
    syncEventSelectorWidth();
    saveEventPreference(currentEvent);
    history.switchEvent();
    resetSession();
    scrambles.restore(currentEvent);
    renderStats();
    renderHistory();
  });
}

timer.bindManualEntry();
dialogs.bindConfirmations();

history.bindRefreshEvents(callback => {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) callback(); });
});
historyView.bindHistoryActions(history);

statistics.bindDetails();
dialogs.bindDetails();

// Last Solve Actions Buttons (Quick DNF, +2, Revert, Delete on main panel)
document.querySelectorAll('.solve-actions .result-action').forEach((button) => {
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const action = button.dataset.action;
    const hasDraft = hasManualTimeDraft();

    if (action === 'dnf' && timer.getPhase() === 'ready') {
      if (manualTimeEntryEnabled && (hasDraft || !history.getLastSolveId())) {
        recordManualTime('dnf');
      } else if (history.getLastSolveId()) {
        applySolveAction(String(history.getLastSolveId()), 'dnf');
      } else {
        recordInspectionDnf();
      }
      return;
    }

    if (action === 'plus2') {
      if (manualTimeEntryEnabled) {
        if (hasDraft) {
          recordManualTime('+2');
        }
        return;
      }
      if (history.getLastSolveId()) {
        applySolveAction(String(history.getLastSolveId()), action);
      }
      return;
    }

    if ((action === 'reset' || action === 'delete') && manualTimeEntryEnabled) {
      if (hasDraft) {
        clearManualTimeDraft();
      }
      return;
    }

    if (!history.getLastSolveId()) {
      return;
    }

    applySolveAction(String(history.getLastSolveId()), action);
    if (action === 'delete') {
      resetSession();
    }
  });
});

// Prevent manual copying/cutting; only the explicit scramble-copy action is allowed.
const { copyText, isEditableTouchTarget, clearAccidentalTouchSelection } = bindClipboard({
  document, window, navigator, timerDisplay, timerPanel,
});

dialogs.bindCopy(copyText);
statistics.bindCopy(copyText);
dialogs.bindDetailActions();

// Run after the action handlers, including branches that return early.
document.querySelectorAll('.solve-actions .result-action, .solve-detail-actions .result-action').forEach((button) => {
  button.addEventListener('click', focusTimerAfterAction);
});

settings.bindMenu(saveThemePreference);
timer.bindPointerInput({ isEditableTouchTarget, clearAccidentalTouchSelection });

settings.bindTimerSettings({
  inspection: {
    enabled: inspectionEnabled,
    onChange(enabled) {
      inspectionEnabled = enabled;
      saveInspectionPreference(enabled);
      if (timer.getPhase() === 'inspecting') resetSession();
      if (!enabled && timer.getPhase() === 'ready') updateDisplay(manualTimeEntryEnabled ? '' : '0.00');
    },
  },
  holdDelay: {
    enabled: holdToStartEnabled,
    onChange(enabled) {
      holdToStartEnabled = enabled;
      saveHoldToStartPreference(enabled);
      if (timer.getPhase() === 'holding') resetSession();
    },
  },
  hideTime: {
    enabled: hideTimeWhileSolving,
    onChange(enabled) {
      hideTimeWhileSolving = enabled;
      saveHideTimePreference(enabled);
    },
  },
  manualEntry: {
    enabled: manualTimeEntryEnabled,
    onChange(enabled) {
      manualTimeEntryEnabled = enabled;
      saveManualTimeEntryPreference(enabled);
      syncManualTimeEntry();
      syncSolveActionAvailability();
      timerDisplay?.blur();
    },
  },
});
settings.applyTheme(initialPalette);
syncSolveActionAvailability();
renderStats();
renderHistory();

if (timerPanel) {
  resetSession();
  scrambles.restore(currentEvent);
}

history.start();

pwa = startPwa({
  document, window, navigator, getComputedStyle, MutationObserver,
  isBusy: () => !timerState || timer.getPhase() !== 'ready' || history.isSaving(),
});
